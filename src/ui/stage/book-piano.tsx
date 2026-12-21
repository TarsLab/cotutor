/**
 * 二上第 76 页琴键题。跟做和手写共用题干、琴键和行位置，数过的量逐步拼成算式。
 * 手写只接原书的两格，不能从示范带入分组编号、算式或得数。
 */
import type { ReactNode } from 'react';
import type { PageFrame } from '../../schema/book-page-steps.ts';
import { TouchCue } from './book-touch-cue.tsx';
import './book-piano.css';

type Lesson = { frame: PageFrame; fraction: number; hint: boolean };
const white = [0, 1, 2, 3, 4, 5, 6];
// 两枚和三枚黑键之间隔着一个空位，点亮键和手势共用实际键位。
const black = [1, 2, 4, 5, 6];
const groups = [0, 1, 2, 3, 4, 5, 6];

function Keyboard({ all, countingBlack, count, hint, expanding }: {
  all: boolean; countingBlack: boolean; count: number; hint: boolean; expanding: boolean;
}) {
  const w = all ? 14 : 68, h = all ? 122 : 210;
  const start = all ? 3.5 : countingBlack ? 1 : .5;
  const end = all ? 45.5 : countingBlack ? 6 : 6.5;
  const y = (countingBlack ? .32 : .81) * h;
  return <svg className="bk-page-piano" viewBox={all ? '-5 -6 696 182' : '-5 -6 486 266'}
    role="img" aria-label={all ? '七组钢琴键' : '一组钢琴键'}>
    {(all ? groups : [0]).map(k => <g key={k} transform={`translate(${k * w * white.length} 0)`}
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
        <rect x={(pos - .3) * w} width={.6 * w} height={h * .64} rx={all ? 1 : 5}
          fill={countingBlack && i < count ? '#b35311' : '#23303e'}/>
        {countingBlack && i < count && <text x={pos * w} y={h * .64 - 15} textAnchor="middle" fontSize="24" fill="white">{i + 1}</text>}
      </g>)}
      {all && <path d={`M0 -3 V${h + 6}`} fill="none" stroke="#d95725" strokeWidth="2.5" strokeDasharray="7 5"/>}
      {all && k < count && <text x={w * 3.5} y={h + 42} textAnchor="middle" fontSize="27" fill="#a64b11">{k + 1}</text>}
    </g>)}
    {hint && <TouchCue gesture="swipe" from={[start * w, y]} to={[end * w, y]} />}
  </svg>;
}

export function Piano(props: Lesson | { field(i: number): ReactNode }) {
  const lesson = 'frame' in props ? props : undefined;
  const frame = lesson?.frame;
  // step 是已经完成的动作数。老师接着念时，保留刚滑完的那排键。
  const action = frame && 'direction' in frame;
  const track = frame ? frame.step - (action ? 0 : 1) : 2;
  const all = track === 2, countingBlack = track === 1;
  const fraction = lesson ? (action ? lesson.fraction : 1) : 0;
  const count = !fraction ? 0 : countingBlack ? black.filter(pos => pos <= 1.5 + fraction * 5).length
    : 1 + Math.round(fraction * 6);
  const counted = all && count ? count : null;
  const multiply = frame?.step === 3;
  return <span className="bk-piano">
    <span className="bk-piano-question">
      <span className="bk-piano-number">2</span>
      <span>一组钢琴键有 7 个白键、5 个黑键。<br/>7 组分别有多少个白键、多少个黑键？</span>
    </span>
    <Keyboard all={all} countingBlack={countingBlack} count={count} hint={!!lesson?.hint} expanding={all && !!action}/>
    <span className={lesson ? 'bk-page-equation' : undefined}>
      <span className="bk-piano-labels" aria-hidden="true">
        {lesson && <span className="bk-piano-math">
          <span>每组</span><span/><span>{all && '组数'}</span><span/><span>{multiply && '总数'}</span>
        </span>}
      </span>
      {['白键', '黑键'].map((kind, i) => {
        const each = i ? black.length : white.length;
        const seen = track > i ? each : track === i && count ? count : null;
        const result = frame?.phase === 'fill' || (!i && frame?.phase === 'result');
        return <span key={kind} className="bk-piano-row">
          <span className="bk-piano-kind">{kind}</span>
          {'field' in props ? props.field(i) : <span className="bk-piano-math">
            <span className="bk-piano-each">{seen}</span>
            <span>{counted && '×'}</span>
            <span className="bk-piano-groups">{counted}</span>
            <span>{multiply && '='}</span>
            <span className="bk-piano-total">{result && each * groups.length}</span>
          </span>}
          <span>{(!lesson || multiply) && '个'}</span>
        </span>;
      })}
    </span>
  </span>;
}
