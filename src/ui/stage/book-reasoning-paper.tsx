/**
 * 口诀变式、看图列式与应用题的独立答卷。手势和听写各占自己的作答位置。
 * 两步题在同一张纸上写，保持第一步可见，预印答句只省去抄题的汉字。
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { BookInk } from '../../schema/index.ts';
import type { ReasoningPlan, WordPlan } from '../../schema/book-activity.ts';
import { cubeStem, type ReviewQuestion } from '../../schema/book-review.ts';
import { factStart, posterConditions } from '../../schema/book-reasoning.ts';
import { fingerTip } from '../../schema/book-reasoning-steps.ts';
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
  plan: ReasoningPlan | WordPlan | ReviewQuestion; ids: string[]; group: number; disabled: boolean;
  openAnswer?: OpenAnswers[string];
  field(i: number): React.ReactNode; illustrate(): React.ReactNode;
  at(id: string): Ink; change(id: string, strokes: Ink): void;
};

export function onSheet(plan?: Props['plan']) {
  if (plan?.layout === 'review') return !!responses[plan.task];
  return plan?.layout === 'word' || plan?.task === 'compare' || plan?.task === 'transfer' || plan?.task === 'price';
}

// 卷首已经印出 heading。这里补全原题的条件和两问，不带跟学时的数量标记。
function WordGiven({ model, numbers: [a, b, c], material }: WordPlan) {
  const { item, units: [unit], target, targetUnit, container, icon } = material;
  switch (model) {
    case 'pencils': return <>一{container}{item}有 {a} {unit}，{b} {container}{item}有多少{unit}？把这些{item}平均分给 {c} {targetUnit}{target}，每{targetUnit}{target}分到几{unit}？</>;
    case 'caps': return <>
      <div>（1）如果用 {b} {unit}{item}做一{targetUnit}{target}，可以做几{targetUnit}？ <CapExample each={b} icon={icon} label={'一' + targetUnit + item + target}/></div>
      <div>（2）如果这些{item}都用上，做 {c} {targetUnit}相同的{target}，每{targetUnit}要用几{unit}{item}？</div>
    </>;
    case 'prices': return <>{a} 元可以买 {b} {unit}同样的{item}，每{unit}{item}多少钱？一{targetUnit}{target}比一{unit}{item}贵 {c} 元，买一{targetUnit}{target}多少钱？</>;
    case 'pots': return <>每 {b} {unit}摆一{targetUnit}{target}，需要 {a} {unit}。但是{item}的数量不够，只能用 {c} {unit}摆一{targetUnit}{target}。要摆几{targetUnit}{target}？最后用了多少{unit}{item}？</>;
  }
}

// 独立游戏里十个落点同样大小。折下后还可以点其他手指，不着色提示对错。
function Fingers({ ids, at, change, disabled, field, target }: Props & { target: number }) {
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
    <div><span>点手指表示{factStart(target, 9)}</span><div className="bk-reason-line"><span>{target} × 9 ＝</span>{field(1)}</div></div>
  </div>;
}

export function Pose({ group, at, ids, change, disabled, field, openAnswer, plan, long, label, units }: Omit<Props, 'plan' | 'illustrate'> & {
  plan?: Props['plan']; long?: boolean; label?: string; units?: string[];
}) {
  const ink = at(ids[0]);
  const text = decodeOral(ink);
  const manual = !text && !!ink.length;
  const mark = /[？?]$/.test(text) ? '' : '？';
  // 听写时只预印明确问到的单位。交卷图保留原笔，避免把预印的字算进孩子的答案。
  const unit = openAnswer?.handwrittenUnit ? '' : openAnswer?.unit ?? questionUnit(text, units);
  const input = <input className="bk-lesson-oral" aria-label="口述问题" placeholder="或用键盘听写"
    data-cell={text ? ids[0] : undefined} data-paper-nav={text ? undefined : ''} disabled={disabled}
    autoComplete="off" enterKeyHint="done" value={text} maxLength={long ? 80 : 32}
    onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }}
    onChange={e => change(ids[0], encodeOral(e.target.value))}/>;
  return <div className="bk-pose">
    {plan?.layout === 'reasoning' && plan.task === 'pose' ? <div>{'（' + (group + 1) + '）' + posterConditions(plan.poster)[group]}</div> : <div>{label ?? '我的问题'}</div>}
    <div className="bk-reason-line">
      {!text && field(0)}
      {!manual && (long ? <label className="bk-oral-block">
        {input}{text && <span aria-hidden="true">{text}{mark}</span>}
      </label> : input)}
      {mark && !(long && text) && <span>{mark}</span>}
    </div>
    {ids.length > 1 && <div className="bk-reason-line bk-open-answer">
      <span>答：</span>{field(1)}<span><span className="bk-open-unit" data-paper-nav="">{unit}</span>。</span>
    </div>}
  </div>;
}

// 同一问的算式、答数在讲稿中相邻。卷面保留先写算式再写答句的习惯。
const responses: Partial<Record<ReviewQuestion['task'], { label: string; unit: string }[]>> = {
  discs: [{ label: '一共有', unit: '个圆片' }],
  books: [{ label: '每组分得', unit: '本' }, { label: '每人分得', unit: '本' }],
  frame: [{ label: '可以搭', unit: '个框架' }],
  reverse: [{ label: '原来的被除数是', unit: '' }, { label: '正确的商是', unit: '' }],
  balls: [{ label: '可以买', unit: '个皮球' }, { label: '可以买', unit: '个篮球' }],
};

function ReviewTask(props: Props & { plan: ReviewQuestion }) {
  const { plan, illustrate, field } = props;
  switch (plan.task) {
    case 'facts': return <div className="bk-review-facts">
      <div>{Array.from({ length: 4 }, (_, i) => <div key={i}>{field(i)}</div>)}</div>
      {illustrate()}
    </div>;
    case 'discs': return illustrate();
    case 'books': return <div className="bk-word-given">
      把 {plan.material.total} 本书平均分给 {plan.material.teams} 个小组，每个小组有 {plan.material.people} 人。每个小组分得多少本？平均每人分得多少本？
    </div>;
    case 'frame': return <div className="bk-review-given">
      <div>有 {plan.material.connectors} 个连接头、很多根小棒，可以搭多少个右图这样的正方体框架？</div>{illustrate()}
    </div>;
    case 'cube': return <>
      <div className="bk-review-given">
        <div>{cubeStem(plan.material)}</div>{illustrate()}
      </div>
      <Pose {...props}/>
    </>;
    case 'reverse': return <div className="bk-word-given">
      一道除法题，除数是 {plan.material.divisor}。{plan.material.student}把被除数的十位数字和个位数字看颠倒了，结果除得的商是 {plan.material.misread}。被除数是多少？这道题正确的商是多少？
    </div>;
    case 'balls': return <div className="bk-review-given">
      <div>皮球、足球、篮球的价格关系如右图所示。有一笔钱正好能买 {plan.material.footballs} 个足球。如果用这笔钱买皮球，可以买几个？买篮球呢？</div>{illustrate()}
    </div>;
    default: return null;
  }
}

export function ReasoningTask(props: Props) {
  const { plan, group, field, illustrate } = props;
  if (plan.layout === 'review') return <ReviewTask {...props} plan={plan}/>;
  if (plan.layout === 'word') return <div className="bk-word-given"><WordGiven {...plan}/></div>;
  switch (plan.task) {
    case 'relay': return <div className="bk-reason-line bk-relay">
      <span>{factStart(plan.relay.targets[group], plan.relay.factor)}</span>{field(0)}
    </div>;
    case 'pairs': return <div className="bk-pair-facts">
      {[0, 2, 4, 6].map(i => <div key={i}>{[i, i + 1].map(j =>
        <div key={j} className="bk-reason-line"><span>{plan.material.factors[j]} × {plan.material.factor} ＝</span>{field(j)}</div>
      )}</div>)}
    </div>;
    case 'fingers': return <Fingers {...props} target={plan.fingers.target}/>;
    case 'intervals': return <>{illustrate()}<div className="bk-lesson-equation">
      {field(0)}<span>×</span>{field(1)}<span>＝</span>{field(2)}<span>（</span>{field(3)}<span>）</span>
    </div></>;
    case 'pose': return <Pose {...props}/>;
    case 'patterns': return <div className="bk-chess-facts">
      <div>{illustrate()}<span>第 {group + 1} 幅</span></div>
      <div>{['乘法', '加法'].map((label, i) => <div key={i} className="bk-reason-line"><span>{label}</span>{field(i)}</div>)}</div>
    </div>;
    case 'compare': return <div className="bk-word-given">
      第一小组有 {plan.material.students} 名同学，每人浇了 {plan.material.each} 棵树，第一小组浇了多少棵树？第二小组比第一小组多浇了 {plan.material.more} 棵树，第二小组浇了多少棵树？
    </div>;
    case 'transfer': return <div className="bk-word-given">
      摩天轮每个轿厢可坐 {plan.material.seats} 人，正好坐满 {plan.material.cabins} 个轿厢。碰碰车 {plan.material.perCar} 人一辆。这群学生一共有多少人？要坐几辆碰碰车？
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
  const answers = plan.layout === 'review' ? responses[plan.task]!
    : plan.layout === 'word' ? wordWork(plan)
    : plan.task === 'price' ? [{ label: '一共需要', unit: '元' }]
    : plan.task === 'transfer' ? [{ label: '一共有', unit: '人' }, { label: '要坐', unit: '辆碰碰车' }]
    : [{ label: '第一小组浇了', unit: '棵' }, { label: '第二小组浇了', unit: '棵' }];
  const one = answers.length === 1;
  const labels = plan.layout === 'review' && plan.task === 'reverse'
    ? ['小明看成的数', '正确的商'] : one ? ['列式'] : ['（1）', '（2）'];
  const line = (i: number, label: string, short = false) =>
    <HandLine id={ids[i]} label={label} at={at} input={input} short={short} focus={ids[i] === correction}/>;
  return <div className="bk-answer-sheet">
    {labels.map((label, i) =>
      <div className="bk-calculation" key={i}>
        <span data-paper-nav={plan.layout === 'review' && plan.task === 'reverse' ? undefined : ''}>{label}</span>
        {line(plan.layout === 'review' ? 2 * i : i, '第' + (i + 1) + '道算式')}
      </div>)}
    <div className="bk-word-answer">
      <span>答：</span>
      {answers.map(({ label, unit }, i) =>
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center' }}>
          <span>{label}</span>{line(plan.layout === 'review' ? 2 * i + 1 : answers.length + i, one ? '答数' : i ? '第二问答数' : '第一问答数', true)}
          <span>{unit}{i === answers.length - 1 ? '。' : '，'}</span>
        </span>)}
    </div>
  </div>;
}
