/**
 * 长度和身体尺的独立答卷。读尺时留出整把图尺，量纸书上的斜线和图形时另配同尺度的活动尺。
 * 记录自己物品的长度只在原书落笔，不在这里另设有标准答案的空。
 */
import { distanceQuestions, unitItems } from '../../schema/book-distance-material.ts';
import { distanceLayouts, type DistanceTask } from '../../schema/book-distance-tasks.ts';
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import { checkInk, readCheck } from '../../schema/book-sharing-tasks.ts';
import { checkOptions, type ChoiceProps } from './book-sharing-choice.tsx';
import { DistanceDrawing } from './book-distance-drawing.tsx';
import { Crossing, Rectangles } from './book-distance-measure.tsx';
import { BodyMatches, HeadLengths } from './book-body-paper.tsx';
import './book-distance-paper.css';

type Crop = [string, number, number, number, number];
const pictures: Partial<Record<DistanceTask, Crop[]>> = {
  spans: [['木棍和脚印', 625, 354, 880, 435]],
  centimeter: [['纸条和厘米尺', 287, 641, 795, 718]],
  pencil: [['铅笔和厘米尺', 155, 211, 665, 285]],
  align: [['量纸长边的三种方法', 157, 345, 818, 425]],
  board: [['量黑板的长', 646, 638, 865, 818]],
  meter: [['用米尺比画', 217, 112, 866, 267]],
  bench: [['跳绳', 149, 728, 340, 823], ['猫', 439, 728, 545, 823], ['长椅', 608, 718, 905, 829]],
  footprints: [['木棍和课桌', 155, 140, 747, 294]],
  longest: [['方格里的三支铅笔', 345, 382, 725, 543]],
  crayon: [['橡皮、蜡笔和厘米尺', 157, 698, 741, 766]],
  readings: [['三张纸条和测量结果', 151, 109, 900, 185]],
  tools: [['四种测量工具', 149, 670, 862, 891]],
  tilt: [['三个方向的线段', 229, 459, 859, 504]],
  straight: [['四条线', 151, 173, 835, 220]],
  sides: [['正方形、三角形和长方形', 147, 281, 797, 363]],
  blocks: [['长方体和正方体', 327, 312, 728, 390]],
  recall: [['蜡笔和厘米尺', 506, 346, 760, 396]],
  strips: [['两张纸条和厘米尺', 147, 182, 880, 237]],
  clip: [['回形针、火柴和一厘米的参照', 148, 334, 825, 417]],
  count: [['三个图形', 150, 109, 769, 179]],
  clothing: [['量身高和肩宽', 216, 600, 776, 804]],
  stride: [['量衣服和摆锥桶', 155, 116, 855, 303]],
  bodyUnits: [['七种身体尺和各自的两端', 125, 498, 916, 820]],
  fit: [['弯路、古树和福字', 94, 665, 896, 788]],
  ancient: [['布手知尺和跬步', 186, 110, 813, 341]],
};
export const distancePicture = (task: DistanceTask, group: number) => pictures[task]?.[group];

export type DistanceProps = ChoiceProps & {
  task: DistanceTask; groups: string[][];
  field(g: number, i: number): React.ReactNode;
  illustrate(g: number): React.ReactNode;
};

function Questions({ task, ids, at, save, edit, select, disabled, pencil, correction, illustrate }: DistanceProps) {
  return <>
    {illustrate(0)}
    {task === 'tilt' && <div>从左往右量，直尺该怎样放？在纸书上试一试。</div>}
    {distanceQuestions[task]?.map(({ ask, options }, i) => {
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
  const { task, ids, groups, at, edit, select, save, pencil, disabled, correction, illustrate } = props;
  const multiple = checkOptions(props);
  const tick = (id: string, word: string, toggle: () => void) =>
    <button key={id} type="button" className="bk-distance-check" data-cell={id} data-focus={id === correction}
      disabled={disabled} aria-pressed={!!readCheck(at(id))} onClick={toggle}>
      {word}<span aria-hidden="true">{readCheck(at(id)) ? '✓' : ''}</span>
    </button>;
  if (task === 'readings') return <>
    {illustrate(0)}
    <div className="bk-distance-checks">
      {ids.map((id, i) => tick(id, ['左图', '中图', '右图'][i], () => multiple.change(i)))}
    </div>
  </>;
  return <div className="bk-distance-checks">
    {groups.map((row, i) => <div key={row[0]} className="bk-distance-item">
      {illustrate(i)}
      {row.map((id, j) => tick(id, '比1米' + (i === 1 ? ['高', '矮'] : ['长', '短'])[j], () => {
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
  const { task, field, illustrate } = props;
  const gap = (i: number, before: string, after: string) =>
    <div key={i} className="bk-distance-fill"><span>{before}</span>{field(0, i)}<span>{after}</span></div>;
  const lines = (labels: string[], unit: string) =>
    <div className="bk-distance-row">{labels.map((word, i) => gap(i, word, unit))}</div>;
  switch (task) {
    case 'centimeter': return <>{illustrate(0)}{gap(0, '纸条长', '厘米。')}</>;
    case 'pencil': return <>{illustrate(0)}{gap(0, '铅笔长', '厘米。')}</>;
    case 'meter': return <>
      {illustrate(0)}
      {gap(0, '每10厘米数一段，1米里有', '段。')}
      {gap(1, '1米＝', '厘米')}
    </>;
    case 'footprints': return <>
      {illustrate(0)}
      <div className="bk-distance-row">{gap(0, '木棍有', '个脚长。')}{gap(1, '课桌高有', '根铅笔长。')}</div>
    </>;
    case 'longest': return <>{illustrate(0)}{gap(0, '第', '号铅笔最长。')}</>;
    case 'compare': return <div className="bk-distance-compare">
      {gap(0, '10米', '10厘米')}{gap(1, '100厘米', '1米')}{gap(2, '80厘米', '1米')}
    </div>;
    case 'crayon': return <>{illustrate(0)}{lines(['橡皮长', '蜡笔长'], '厘米')}</>;
    case 'cut': return <>
      {gap(0, '1米＝', '厘米')}
      {gap(1, '每段10厘米，剪去30厘米是', '段。')}
      {gap(2, '还剩', '厘米。')}
    </>;
    case 'sides': case 'count': return <>{illustrate(0)}{lines(['左图', '中图', '右图'], '条')}</>;
    case 'units': case 'objects': case 'chooseUnit':
      return <>{unitItems[task].map((word, i) => gap(i, word, '。'))}</>;
    case 'blocks': return <>{illustrate(0)}{lines(['长方体有', '正方体有'], '条线段。')}</>;
    case 'crossing': return <><Crossing/>{gap(0, '乌龟要爬', '厘米才能吃到小鱼。')}
      <div>你还能提出什么数学问题？试着说一说、解一解。</div></>;
    case 'recall': return <>{gap(0, '1米＝', '厘米')}{illustrate(0)}{gap(1, '蜡笔长', '厘米。')}</>;
    case 'strips': return <>{illustrate(0)}{lines(['左边纸条长', '右边纸条长'], '厘米')}</>;
    case 'clip': return <><div>把图中标出的1厘米当作一段，估一估。</div>
      {illustrate(0)}{lines(['回形针约', '火柴约'], '厘米')}</>;
    case 'rectangle': return <Rectangles field={field}/>;
    case 'heads': return <HeadLengths field={field} ids={props.ids}/>;
    case 'half': return <>
      <div>一根铁丝，先用去一半，再用去剩下的一半，最后剩下3米。</div>
      {gap(0, '第一次用完后还剩', '米。')}
      {gap(1, '这根铁丝原来长', '米。')}
    </>;
  }
}

export function DistancePaper(props: DistanceProps) {
  switch (distanceLayouts[props.task].mode) {
    case 'select': return <Questions {...props}/>;
    case 'check': return <Checks {...props}/>;
    case 'match': return <BodyMatches key={String(props.pencil.erasing)} {...props}/>;
    case 'tick': case 'line': case 'join': return <DistanceDrawing {...props}/>;
    case 'digits': case 'unit': case 'sign': return <Written {...props}/>;
    case 'observe': return null;
  }
}
