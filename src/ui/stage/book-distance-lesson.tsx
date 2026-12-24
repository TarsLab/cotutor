/**
 * 图尺的移动和转角取手势进度。斜线读数与物体端点共用图内刻度，
 * 作答盘也调用静止的尺和文具，不复用跟学中画出的轨迹。
 */
import { golombTicks } from '../../schema/book-distance-material.ts';
import { ink, range, red, teal, type DistancePicture, type TickStrip } from '../../schema/book-distance-board.ts';
import { ArticleDrawing } from './book-distance-articles.tsx';
import { BodyDrawing } from './book-body-picture.tsx';
export { ArticleDrawing };

type Progress = { step: number; fraction: number; demo: boolean };
function progress(i: number, { step, fraction, demo }: Progress) {
  return demo || step > i ? 1 : step < i ? 0 : Math.max(0, fraction);
}

export function Scale({ rule, ratio = 1 }: { rule: TickStrip; ratio?: number }) {
  const { first, end, gap, start, angle, move, style } = rule;
  const [x, y] = start.map((n, i) => move ? n * ratio + move.from[i] * (1 - ratio) : n);
  const turn = move ? angle * ratio + move.angle * (1 - ratio) : angle;
  const metre = style === 'metre', sparse = style === 'sparse', blank = style === 'blank';
  const marks = sparse ? golombTicks : range((end - first) / (metre ? 10 : 1) + 1).map(i => first + i * (metre ? 10 : 1));
  const width = (end - first) * gap, font = Math.min(32, (metre ? gap * 10 : gap) * .55);
  return <g transform={'translate(' + x + ' ' + y + ') rotate(' + turn + ')'}>
    <rect x="-24" width={width + 48} height="80" rx="5" stroke="#538ca4" strokeWidth="2" fill="#e1f0fb"/>
    {!sparse && !blank && range((end - first) * (metre ? 1 : 10)).map(i =>
      i % 10 !== 0 && <path key={i} d={'M' + i * gap / (metre ? 1 : 10) + ' 0v' + (i % 5 ? 11 : 19)}
        stroke="#39749a" strokeWidth="1.5"/>)}
    {marks.map(n => (!blank || n === first) && <g key={n} transform={'translate(' + (n - first) * gap + ' 0)'}>
      <path d="M0 0V31" stroke={ink} strokeWidth="3"/>
      <text fontSize={font} fill={ink} y="66">{n}</text>
    </g>)}
  </g>;
}

export function DistanceIllustration({ picture, ...state }: Progress & { picture: DistancePicture }) {
  const { items, traces } = picture;
  return <>
    {items.map((item, i) => {
      if ((item.after ?? 0) > state.step || item.until !== undefined && state.step >= item.until) return null;
      switch (item.type) {
        case 'body': return <BodyDrawing key={i} item={item} progress={index => progress(index, state)}/>;
        case 'ruler': return <Scale key={i} rule={item} ratio={item.move && progress(item.move.step, state)}/>;
        case 'piece': return <ArticleDrawing key={i} item={item}/>;
        case 'label': return <text key={i} x={item.x} y={item.y} fontSize={item.size} fill={ink}>{item.value}</text>;
        case 'path': return <path key={i} d={item.d} stroke={item.color} strokeWidth={item.width} fill="none"
          strokeLinecap="round" strokeLinejoin="round" strokeDasharray={item.dashed ? '9 8' : undefined}/>;
      }
    })}
    {traces.map((a, i) => {
      const t = progress(i, state);
      if (!a || t <= 0) return null;
      const [x, y] = a.from;
      if (a.gesture === 'tap') return <circle key={i} cx={x} cy={y} r={16} fill="none" stroke={red} strokeWidth="5"/>;
      const u = x + t * (a.to[0] - x), v = y + t * (a.to[1] - y);
      return <g key={i} fill={red}>
        <path d={'M' + x + ' ' + y + 'L' + u + ' ' + v} stroke={teal} strokeWidth="9" strokeLinecap="round" opacity=".85"/>
        <circle cx={x} cy={y} r="7"/><circle cx={u} cy={v} r="7"/>
      </g>;
    })}
  </>;
}
