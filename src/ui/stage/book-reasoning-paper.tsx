/**
 * 口诀变式、看图列式与应用题的独立答卷。手势和听写各占自己的作答位置。
 * 两步题在同一张纸上写，保持第一步可见，预印答句只省去抄题的汉字。
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { BookInk } from '../../schema/index.ts';
import type { ReasoningPlan, WordPlan } from '../../schema/book-activity.ts';
import { posterConditions } from '../../schema/book-reasoning.ts';
import { fingerTip, pairFactor } from '../../schema/book-reasoning-steps.ts';
import { wordWork } from '../../schema/book-word-steps.ts';
import { decodeOral, encodeOral, questionUnit, type OpenAnswers } from '../../schema/book-squares.ts';
import { FingerHands } from './book-reasoning-picture.tsx';
import { CapExample } from './book-word-picture.tsx';
import { WRITE_INK } from './cell-pad.tsx';
import type { usePaperPen } from './paper-pen.ts';
import './book-reasoning-paper.css';

type Ink = BookInk['ink'];
type Pen = ReturnType<typeof usePaperPen>;
type Props = {
  plan: ReasoningPlan | WordPlan; ids: string[]; group: number; disabled: boolean;
  openAnswer?: OpenAnswers[string];
  field(i: number): React.ReactNode; illustrate(): React.ReactNode;
  at(id: string): Ink; change(id: string, strokes: Ink): void;
};

export function onSheet(plan?: Props['plan']) {
  return plan?.layout === 'word' || plan?.task === 'compare' || plan?.task === 'transfer' || plan?.task === 'price';
}

// 卷首已经印出 heading。这里补全原题的条件和两问，不带跟学时的数量标记。
function WordGiven({ model, numbers: [a, b, c] }: WordPlan) {
  switch (model) {
    case 'pencils': return <>一盒铅笔有 {a} 支，{b} 盒铅笔有多少支？把这些铅笔平均分给 {c} 名同学，每名同学分到几支？</>;
    case 'caps': return <>
      <div>（1）如果用 {b} 个瓶盖做一条毛毛虫，可以做几条？ <CapExample each={b}/></div>
      <div>（2）如果这些瓶盖都用上，做 {c} 条相同的毛毛虫，每条要用几个瓶盖？</div>
    </>;
    case 'prices': return <>{a} 元可以买 {b} 支同样的铅笔，每支铅笔多少钱？一支中性笔比一支铅笔贵 {c} 元，买一支中性笔多少钱？</>;
    case 'pots': return <>每 {b} 盆摆一个图案，需要 {a} 盆。但是盆花的数量不够，只能用 {c} 盆摆一个图案。要摆几个图案？最后用了多少盆花？</>;
  }
}

// 独立游戏里十个落点同样大小。折下后还可以点其他手指，不着色提示对错。
function Fingers({ ids, at, change, disabled, field }: Props) {
  const folded = at(ids[0])[0]?.[0]?.[0] ?? 0;
  return <div className="bk-finger-game">
    <div className="bk-hands">
      <svg viewBox="0 0 800 340" aria-label="双手" data-cell={ids[0]}>
        <FingerHands folded={folded}/>
      </svg>
      {Array.from({ length: 10 }, (_, i) => {
        const [x, y] = fingerTip(i + 1);
        return <button type="button" key={i} data-paper-nav="" disabled={disabled}
          aria-label={'弯下第' + (i + 1) + '根手指'} aria-pressed={folded === i + 1}
          style={{ left: x / 8 + '%', top: (y - 34) / 3.4 + '%' }}
          onClick={() => change(ids[0], folded === i + 1 ? [] : [[[i + 1, 0]]])}/>;
      })}
    </div>
    <div><span>点手指表示六九</span><div className="bk-reason-line"><span>6 × 9 ＝</span>{field(1)}</div></div>
  </div>;
}

function Pose({ group, at, ids, change, disabled, field, openAnswer }: Props) {
  const ink = at(ids[0]);
  const text = decodeOral(ink);
  const manual = !text && !!ink.length;
  // 听写时只预印明确问到的单位。交卷图保留原笔，避免把预印的字算进孩子的答案。
  const unit = openAnswer?.handwrittenUnit ? '' : openAnswer?.unit ?? questionUnit(text);
  return <div className="bk-pose">
    <div>{'（' + (group + 1) + '）' + posterConditions[group]}</div>
    <div className="bk-reason-line">
      {!text && field(0)}
      {!manual && <input className="bk-lesson-oral" aria-label="口述问题" placeholder="或用键盘听写"
        data-cell={text ? ids[0] : undefined} data-paper-nav={text ? undefined : ''} disabled={disabled}
        autoComplete="off" enterKeyHint="done" value={text} maxLength={32}
        onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }}
        onChange={e => change(ids[0], encodeOral(e.target.value))}/>}
      {!/[？?]$/.test(text) && <span>？</span>}
    </div>
    <div className="bk-reason-line bk-open-answer">
      <span>答：</span>{field(1)}<span><span className="bk-open-unit" data-paper-nav="">{unit}</span>。</span>
    </div>
  </div>;
}

export function ReasoningTask(props: Props) {
  const { plan, group, field, illustrate } = props;
  if (plan.layout === 'word') return <div className="bk-word-given"><WordGiven {...plan}/></div>;
  switch (plan.task) {
    case 'relay': return <div className="bk-reason-line bk-relay">
      <span>{group ? '七九' : '五九'}</span>{field(0)}
    </div>;
    case 'pairs': return <div className="bk-pair-facts">
      {[0, 2, 4, 6].map(i => <div key={i}>{[i, i + 1].map(j =>
        <div key={j} className="bk-reason-line"><span>{pairFactor(j)} × 9 ＝</span>{field(j)}</div>
      )}</div>)}
    </div>;
    case 'fingers': return <Fingers {...props}/>;
    case 'intervals': return <>{illustrate()}<div className="bk-lesson-equation">
      {field(0)}<span>×</span>{field(1)}<span>＝</span>{field(2)}<span>（</span>{field(3)}<span>）</span>
    </div></>;
    case 'pose': return <Pose {...props}/>;
    case 'patterns': return <div className="bk-chess-facts">
      <div>{illustrate()}<span>第 {group + 1} 幅</span></div>
      <div>{['乘法', '加法'].map((label, i) => <div key={i} className="bk-reason-line"><span>{label}</span>{field(i)}</div>)}</div>
    </div>;
    case 'compare': return <div className="bk-word-given">
      第一小组有 7 名同学，每人浇了 9 棵树，第一小组浇了多少棵树？第二小组比第一小组多浇了 7 棵树，第二小组浇了多少棵树？
    </div>;
    case 'transfer': return <div className="bk-word-given">
      摩天轮每个轿厢可坐 4 人，正好坐满 3 个轿厢。碰碰车 2 人一辆。这群学生一共有多少人？要坐几辆碰碰车？
    </div>;
    case 'price': return null;
  }
}

// 白纸横跨屏幕。书写坐标在格内等比例取样，转屏后旧笔迹仍在同一问内，不能串到相邻行。
function HandLine({ id, label, at, input, short, focus }: {
  id: string; label: string; at(id: string): Ink; input: Pen; short?: boolean; focus: boolean;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [ratio, setRatio] = useState(short ? 1.5 : 6);
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width && rect.height) setRatio(rect.width / rect.height);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el); measure();
    return () => observer.disconnect();
  }, []);
  const strokes = at(id);
  const h = Math.min(1000, Math.round(1000 / ratio)), w = Math.min(1000, Math.round(1000 * ratio));
  let half = w / 2, bottom = h;
  for (const line of strokes) for (const [x, y] of line) {
    half = Math.max(half, Math.abs(x - 500));
    bottom = Math.max(bottom, y);
  }
  const frame = [500 - half, 0, half * 2, bottom] as const;
  return <svg className={short ? 'bk-respond' : 'bk-calculate'} aria-label={label} role="img"
    data-cell={id} data-paper-ink="" data-focus={focus} ref={ref} viewBox={frame.join(' ')}
    onPointerDown={e => input.down(e, id, frame)} onPointerMove={input.move}
    onPointerUp={input.end} onPointerCancel={input.end} onLostPointerCapture={input.end}>
    {strokes.map((s, i) => <path key={i} d={'M' + s.join('L')} fill="none" stroke={WRITE_INK}
      strokeWidth={short ? 20 : 3.4} strokeLinecap="round" strokeLinejoin="round"/>)}
  </svg>;
}

export function AnswerSheet({ plan, ids, at, input, correction }: Pick<Props, 'plan' | 'ids' | 'at'> & {
  input: Pen; correction?: string;
}) {
  const answers = plan.layout === 'word' ? wordWork(plan)
    : plan.task === 'price' ? [{ label: '一共需要', unit: '元' }]
    : plan.task === 'transfer' ? [{ label: '一共有', unit: '人' }, { label: '要坐', unit: '辆碰碰车' }]
    : [{ label: '第一小组浇了', unit: '棵' }, { label: '第二小组浇了', unit: '棵' }];
  const one = answers.length === 1;
  const line = (i: number, label: string, short = false) =>
    <HandLine id={ids[i]} label={label} at={at} input={input} short={short} focus={ids[i] === correction}/>;
  return <div className="bk-answer-sheet">
    {(one ? ['列式'] : ['（1）', '（2）']).map((label, i) =>
      <div className="bk-calculation" key={i}>
        <span data-paper-nav="">{label}</span>{line(i, '第' + (i + 1) + '道算式')}
      </div>)}
    <div className="bk-word-answer">
      <span>答：</span>
      {answers.map(({ label, unit }, i) =>
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center' }}>
          <span>{label}</span>{line(answers.length + i, one ? '价钱' : i ? '第二问答数' : '第一问答数', true)}
          <span>{unit}{i === answers.length - 1 ? '。' : '，'}</span>
        </span>)}
    </div>
  </div>;
}
