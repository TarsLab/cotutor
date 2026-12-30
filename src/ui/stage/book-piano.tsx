/**
 * 琴键跟学示范。数过的量逐步拼成算式，回看只画本步的预印笔画。
 */
import { count as groupCount } from '../../schema/book-lesson-story.ts';
import { illustrationPlan } from '../../schema/book-illustration.ts';
import type { Keyboard as Keys } from '../../schema/book-figure-material.ts';
import type { PageFrame } from '../../schema/book-page-steps.ts';
import { keyboardSize, type PageSwipe } from './book-page-gesture.ts';
import { TouchCue } from './book-touch-cue.tsx';
import type { BookInk } from '../../schema/index.ts';
import './book-piano.css';

type Lesson = { frame: PageFrame; fraction: number; hint?: PageSwipe };

function Keyboard({ octaves, keyboard, all, countingBlack, count, hint, expanding, paper }: {
  octaves: number; keyboard: Keys; all: boolean; countingBlack: boolean; count: number; hint?: PageSwipe; expanding: boolean; paper?: boolean;
}) {
  const { black } = keyboard, white = Array.from({ length: keyboard.white }, (_, i) => i);
  const { w, h, blackHeight } = keyboardSize(all, octaves, white.length);
  const groups = Array.from({ length: all ? octaves : 1 }, (_, i) => i);
  return <svg className="bk-page-piano" viewBox={paper ? '-5 -6 696 134' : all ? '-5 -6 696 182' : '-5 -6 486 266'}
    role="img" aria-label={groupCount(groups.length) + '组钢琴键'}>
    {groups.map(k => <g key={k} transform={`translate(${k * w * white.length} 0)`}
      className={expanding && k > 0 ? 'bk-piano-more' : undefined} style={expanding ? { animationDelay: k * 40 + 'ms' } : undefined}>
      {white.map(i => {
        const lit = all ? k < count || (expanding && k === 0) : countingBlack || i < count;
        return <g key={i}>
          <rect x={i * w} width={w} height={h} rx={all ? 1 : 4} stroke="#344e61" strokeWidth={all ? 1 : 2}
            fill="#fff" className={lit ? 'bk-piano-lit' : undefined}/>
          {!all && lit && <text x={(i + .5) * w} y={h - 19} textAnchor="middle" fontSize="28" fill="#126672">{i + 1}</text>}
        </g>;
      })}
      {black.map((pos, i) => <g key={i}>
        <rect x={(pos - .3) * w} width={.6 * w} height={blackHeight} rx={all ? 1 : 5}
          fill={countingBlack && i < count ? '#b35311' : '#23303e'}/>
        {countingBlack && i < count && <text x={pos * w} y={blackHeight - 15} textAnchor="middle" fontSize="24" fill="white">{i + 1}</text>}
      </g>)}
      {all && <path d={`M0 -3 V${h + 6}`} fill="none" stroke="#d95725" strokeWidth="2.5" strokeDasharray="7 5"/>}
      {all && k < count && <text x={w * white.length / 2} y={h + 42} textAnchor="middle" fontSize="27" fill="#a64b11">{k + 1}</text>}
    </g>)}
    {hint && <TouchCue {...hint}/>}
  </svg>;
}

function PianoHeading({ zone, paper }: { zone: string; paper?: boolean }) {
  const { heading, badge } = illustrationPlan(zone)!;
  return (
    <span className="bk-piano-question">
      <span className={paper ? 'bk-paper-number' : 'bk-piano-number'}>{badge}</span>
      <span>{heading.replace('。', '。\n').trim()}</span>
    </span>
  );
}

function PaperKeys({ zone }: { zone: string }) {
  const plan = illustrationPlan(zone);
  if (plan?.task !== 'keys') return null;
  return <Keyboard octaves={plan.diagram.octaves} keyboard={plan.material} all countingBlack={false} count={0} expanding={false} paper/>;
}

export function Piano({ zone, octaves, keyboard, frame, fraction: swipe, hint }: Lesson & { zone: string; octaves: number; keyboard: Keys }) {
  const { white, black } = keyboard;
  // step 是已经完成的动作数。老师接着念时，保留刚滑完的那排键。
  const action = 'direction' in frame;
  const track = frame.step - (action ? 0 : 1);
  const all = track === 2, countingBlack = track === 1;
  const fraction = action ? swipe : 1;
  const count = !fraction ? 0 : countingBlack ? black.filter(pos => pos <= black[0] + .5 + fraction * (black.at(-1)! - black[0])).length
    : 1 + Math.round(fraction * ((all ? octaves : white) - 1));
  const counted = all && count ? count : null;
  const multiply = frame.step === 3;
  return <span className="bk-piano">
    <PianoHeading zone={zone}/>
    <Keyboard octaves={octaves} keyboard={keyboard} all={all} countingBlack={countingBlack} count={count} hint={hint} expanding={all && !!action}/>
    <span className="bk-page-equation">
      <span className="bk-piano-labels" aria-hidden="true">
        <span className="bk-piano-math">
          <span>每组</span><span/><span>{all && '组数'}</span><span/><span>{multiply && '总数'}</span>
        </span>
      </span>
      {['白键', '黑键'].map((kind, i) => {
        const each = i ? black.length : white;
        const seen = track > i ? each : track === i && count ? count : null;
        const result = frame.phase === 'fill' || (!i && frame.phase === 'result');
        return <span key={kind} className="bk-piano-row">
          <span className="bk-piano-kind">{kind}</span>
          <span className="bk-piano-math">
            <span className="bk-piano-each">{seen}</span>
            <span>{counted && '×'}</span>
            <span className="bk-piano-groups">{counted}</span>
            <span>{multiply && '='}</span>
            <span className="bk-piano-total">{result && each * octaves}</span>
          </span>
          <span>{multiply && '个'}</span>
        </span>;
      })}
    </span>
  </span>;
}

/** 跟学示范的分步笔画。独立答卷按随书程序加载，不能把孩子的答案传回示范。 */
export function PianoExample({ zone, work, answers, marks = [] }: {
  zone: string; work: BookInk['ink']; answers: BookInk['ink'][]; marks?: BookInk['ink'];
}) {
  function area(name: string, strokes: BookInk['ink'], height: number, width: number, color = '#4a5260') {
    return <svg className={name} aria-hidden="true" viewBox={'0 0 1000 ' + height}>
      {strokes.map((stroke, i) => <path key={i} d={'M' + stroke.join('L')}
        stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}
    </svg>;
  }
  return <div className="bk-piano-paper">
    <div className="bk-piano-stem">
      <PianoHeading zone={zone} paper/>
      <div className="bk-piano-keys">
        <PaperKeys zone={zone}/>
        {area('bk-piano-marks', marks, 193, 4, '#b74c1e')}
      </div>
    </div>
    {area('bk-piano-work', work, 360, 6)}
    <div className="bk-piano-answer">
      答：有{area('bk-page-field', answers[0], 480, 23)}个白键，
      {area('bk-page-field', answers[1], 480, 23)}个黑键。
    </div>
  </div>;
}
